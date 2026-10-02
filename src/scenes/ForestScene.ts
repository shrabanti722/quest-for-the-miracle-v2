/**
 * Forest of Whispers (v1 scene, minimally converted in v2 Phase 1; the forest
 * agent reworks it).
 *
 * The forest is busy: birds, rustle, petals, false glimmers off the path.
 * Stand still for 2 s (anywhere past the trailhead) and the ambience ducks, a
 * faint bell becomes audible, panned toward the wind chime, and light orbs trace
 * the way. The reveal is a Discovery ('forest-chime'): 3 s still near the chime,
 * or Listen, or Show the way → a ring of light travels out, the exit mist parts,
 * clue line.
 */
import Phaser from 'phaser';
import { audio, type Material } from '../audio/AudioDirector';
import { Discovery } from '../core/Discovery';
import { HintEscalation } from '../core/Interactables';
import type { Mote } from '../core/Particles';
import { SPRITE_OVERSAMPLE } from '../core/Player';
import { services } from '../core/services';
import { WorldScene } from '../core/WorldScene';
import { LINES } from '../data/lines';
import { FOREST_TEXT } from '../data/text/forest';
import type { ForestPoints } from '../data/worlds';
import { VISTA_ZOOM } from '../core/CameraRig';

export class ForestScene extends WorldScene {
  readonly world = 'forest' as const;
  readonly soundscape = 'forest' as const;
  override readonly stillThreshold = 2;

  private P!: ForestPoints;
  private chime!: Phaser.GameObjects.Image;
  private chimeGlow!: Phaser.GameObjects.Image;
  private heardBell = false;
  private solved = false;
  private hiddenLights: Mote[] = [];
  private exitMist: Mote[] = [];
  private bellTimer = 0;
  private listening = false;
  private hints!: HintEscalation;
  private hintStage = 0;
  private stage2Timer = 0;
  private zoneStart = 1200;
  private chimeSwing = 0;

  constructor() {
    super('Forest');
  }

  override init(data: object): void {
    super.init(data);
    this.heardBell = false;
    this.solved = false;
    this.hiddenLights = [];
    this.exitMist = [];
    this.listening = false;
    this.hintStage = 0;
  }

  protected setup(): void {
    this.P = this.layout.points as unknown as ForestPoints;
    const P = this.P;
    this.zoneStart = Math.max(900, Math.min(P.npc.x + 700, P.chime.x - 1400));

    this.particles.wind = 34;
    this.particles.setPetals(46);
    for (const g of P.falseGlimmers) this.particles.fireflies(g.x, g.y - 34, 8, 80, true);
    // a few honest fireflies deeper in the forest, for texture
    this.particles.fireflies(P.chime.x - 500, 470, 4, 200, false, 38);

    for (const h of P.hiddenLights) {
      // just behind the traveller, in front of the ground layer
      const m = this.particles.orb(h.x, h.y - 18, 0.42, 0xfff0c8, 45);
      m.baseAlpha = 0;
      m.converges = false;
      this.hiddenLights.push(m);
    }

    // the wind chime: dim and half-lost in the undergrowth until it is heard
    const s = 0.72 / (this.Q * SPRITE_OVERSAMPLE);
    this.chimeGlow = this.add
      .image(P.chime.x, P.chime.y - 40, 'common:orb')
      .setBlendMode(Phaser.BlendModes.ADD)
      .setTint(0xfff0c8)
      .setAlpha(0)
      .setScale(1.6 / this.Q)
      .setDepth(48);
    this.chime = this.add
      .image(P.chime.x, P.chime.y, 'common:chime')
      .setOrigin(0.5, 1)
      .setScale(s)
      .setDepth(49 + (P.chime.y - 540) / 1000)
      .setAlpha(0.35)
      .setTint(0x9a90b8);
    new Discovery(this, {
      id: 'forest-chime',
      zone: { x0: P.chime.x - 300, x1: P.chime.x + 120 },
      verb: LINES.verbs.listen,
      verbAt: { x: P.chime.x, y: Math.max(P.chime.y, this.layout.band[0] + 10), r: 110 },
      name: FOREST_TEXT.chimeName,
      hint: FOREST_TEXT.hint,
      onStart: () => this.ringChime(),
      restore: () => this.showSolved(),
    });

    // the exit is veiled in mist until the chime sounds
    const mx = P.exitMist.x;
    this.exitMist = [
      ...this.particles.mist(mx, P.exitMist.y - 30, 7, 240, 1.2, 0.9, 56),
      ...this.particles.mist(mx + 60, P.exitMist.y - 130, 5, 300, 1.4, 0.8, 56),
      ...this.particles.mist(mx - 40, P.exitMist.y + 40, 4, 200, 1.0, 0.85, 57),
    ];
    this.exitMist.forEach((m) => (m.converges = false));
    this.exitOpen = false;

    // world cues only (the text hint and Show the way come from the Discovery)
    this.hints = new HintEscalation(
      (stage) => (this.hintStage = stage),
      () => (this.hintStage = 0),
    );
  }

  /** Completed state, instantly (reload / revisit). */
  private showSolved(): void {
    this.solved = true;
    this.heardBell = true;
    this.chime.setAlpha(1).clearTint();
    this.chimeGlow.setAlpha(0.3);
    this.partMist(true);
    this.exitOpen = true;
  }

  protected override constrain(x: number, y: number, px: number, py: number): { x: number; y: number } {
    const c = super.constrain(x, y, px, py);
    if (!this.exitOpen) {
      const wall = this.P.exitMist.x - 130;
      if (c.x > wall) c.x = Math.max(px > wall ? wall : px, wall);
    }
    return c;
  }

  protected material(_x: number, y: number): Material {
    return y > 566 && y < 614 ? 'dirt' : 'grass';
  }

  private get inZone(): boolean {
    return this.player.x > this.zoneStart && !this.solved;
  }

  private panToChime(): number {
    return Phaser.Math.Clamp((this.P.chime.x - this.player.x) / 700, -1, 1);
  }

  protected override onStillReached(): void {
    if (!this.inZone) return;
    this.listening = true;
    audio.duck('ambience', 0.3, 1.6);
    this.bellTimer = 0.2;
    // orbs trace the way toward the chime
    this.traceToChime(4);
    if (!this.heardBell) {
      this.heardBell = true;
      services.overlay.caption(FOREST_TEXT.capBell);
      services.overlay.hint(null);
      this.tweens.add({ targets: this.chime, alpha: 1, duration: 2500 });
      this.chime.setTint(0xffffff);
      this.tweens.add({ targets: this.chimeGlow, alpha: 0.45, duration: 2500 });
    }
  }

  protected override onStillEnd(): void {
    super.onStillEnd();
    if (this.listening) {
      this.listening = false;
      audio.duck('ambience', 1, 1.2);
    }
  }

  private traceToChime(n: number): void {
    const P = this.P;
    const sx = this.player.x + Math.sign(P.chime.x - this.player.x) * 20;
    const sy = this.player.y - 40;
    const dist = Math.abs(P.chime.x - sx);
    if (dist < 120) return;
    const mid1 = { x: sx + (P.chime.x - sx) * 0.33, y: sy - 50 };
    const mid2 = { x: sx + (P.chime.x - sx) * 0.66, y: sy - 30 };
    const end = { x: P.chime.x, y: P.chime.y - 50 };
    for (let i = 0; i < n; i++) {
      this.time.delayedCall(i * 450, () => {
        if (!this.sys.isActive()) return;
        this.particles.trace([{ x: sx, y: sy }, mid1, mid2, end], Math.max(60, 26000 / dist) * 1.2, 0.34);
      });
    }
  }

  /** The reveal (Discovery onStart): visible within a second, done after ~3 s. */
  private ringChime(): Promise<void> {
    this.solved = true;
    this.heardBell = true;
    services.overlay.hint(null);
    const P = this.P;
    this.tweens.add({ targets: this.chime, alpha: 1, duration: 600 });
    this.chime.clearTint();
    audio.chime(Phaser.Math.Clamp((P.chime.x - this.player.x) / 500, -0.6, 0.6));
    this.time.delayedCall(900, () => this.motif('soft', P.chime.x));
    audio.duck('ambience', 0.55, 1);
    services.overlay.caption(FOREST_TEXT.capChime);
    this.chimeSwing = 1;
    this.tweens.add({ targets: this.chimeGlow, alpha: 0.9, scale: 3 / this.Q, duration: 600, yoyo: true, hold: 800 });
    // the tone travels outward as rings of light
    this.lightRing(P.chime.x, P.chime.y - 50, 14, 4200);
    this.time.delayedCall(700, () => this.lightRing(P.chime.x, P.chime.y - 50, 10, 3600, 60, 0xffe8f4));
    this.rig.targetZ = VISTA_ZOOM;
    // hidden lights brighten and drift toward the exit
    this.hiddenLights.forEach((m, i) =>
      this.time.delayedCall(300 + i * 200, () => {
        m.baseAlpha = 0.9;
        this.particles.trace([{ x: m.x, y: m.y }, { x: (m.x + P.exitMist.x) / 2, y: m.y - 30 }, { x: P.exitMist.x, y: P.exitMist.y - 60 }], 70, 0.3);
      }),
    );
    this.time.delayedCall(1500, () => {
      this.partMist(false);
      services.overlay.caption(FOREST_TEXT.capMist);
      this.exitOpen = true;
      audio.duck('ambience', 1, 4);
    });
    this.time.delayedCall(2600, () => void services.overlay.clue(FOREST_TEXT.clue));
    return new Promise((r) => this.time.delayedCall(3000, r));
  }

  private partMist(instant: boolean): void {
    const cx = this.P.exitMist.x;
    for (const m of this.exitMist) {
      const dir = m.ax < cx ? -1 : 1;
      if (instant) {
        m.ax += dir * 300;
        m.baseAlpha = 0.12;
        m.alpha = 0.12;
      } else {
        this.tweens.add({ targets: m, ax: m.ax + dir * (220 + Math.random() * 160), ay: m.ay - 40 * Math.random(), baseAlpha: 0.14, alpha: 0.14, duration: 5000, ease: 'Sine.easeInOut' });
      }
    }
  }

  protected sceneUpdate(dt: number): void {
    const P = this.P;
    const t = this.stillness.t;
    this.hints.update(dt, this.inZone && !this.heardBell, this.solved);

    // hidden lights: appear with stillness, nearest first
    for (const m of this.hiddenLights) {
      if (this.solved) continue;
      const prox = Phaser.Math.Clamp(1 - Math.abs(m.ax - this.player.x) / 800, 0, 1);
      const flicker = this.hintStage >= 1 ? 0.08 * Math.max(0, Math.sin(this.sceneTime * 2 + m.ax)) : 0;
      m.baseAlpha = Math.min(1, t * prox * 0.95 + flicker * prox);
    }

    // the faint bell, repeating while the traveller listens
    if (this.listening && !this.solved) {
      this.bellTimer -= dt;
      if (this.bellTimer <= 0) {
        this.bellTimer = 2.6;
        const d = Math.abs(P.chime.x - this.player.x);
        const gain = 0.03 + 0.05 * Phaser.Math.Clamp(1 - d / 2500, 0, 1);
        audio.trailBell(this.panToChime(), gain);
        this.tweens.add({ targets: this.chimeGlow, alpha: 0.75, duration: 300, yoyo: true });
      }
      if (this.stillness.stillFor > 9 && Math.floor(this.stillness.stillFor) % 7 === 0 && this.bellTimer > 2.5) this.traceToChime(2);
    }

    // stronger world cue: an orb drifts toward the chime every few seconds, the bell whispers even in motion
    if (this.hintStage >= 2 && !this.heardBell) {
      this.stage2Timer -= dt;
      if (this.stage2Timer <= 0) {
        this.stage2Timer = 5.5;
        this.traceToChime(1);
        audio.trailBell(this.panToChime(), 0.012);
      }
    }

    // chime sway
    this.chimeSwing = Math.max(0, this.chimeSwing - dt * 0.25);
    this.chime.rotation = Math.sin(this.sceneTime * (1.2 + this.chimeSwing * 4)) * (0.02 + this.chimeSwing * 0.12);
  }
}
