/**
 * The signature mechanic. Tracks movement and emits:
 *   still:start            after 0.35 s without movement
 *   still:progress (t)     every frame, t = clamp(stillFor / threshold, 0, 1)
 *   still:reached          once when stillFor ≥ threshold
 *   still:end              on the first movement after a still:start
 * It is never announced to the player.
 */
import Phaser from 'phaser';

export class Stillness extends Phaser.Events.EventEmitter {
  stillFor = 0;
  threshold: number;
  private started = false;
  private reached = false;
  enabled = true;

  constructor(threshold = 3) {
    super();
    this.threshold = threshold;
  }

  get t(): number {
    return Math.min(1, this.stillFor / this.threshold);
  }

  get isStill(): boolean {
    return this.started;
  }

  setThreshold(s: number): void {
    this.threshold = s;
    this.reached = this.stillFor >= s;
  }

  update(dt: number, speed: number, inputActive: boolean): void {
    const moving = speed > 2 || inputActive || !this.enabled;
    if (moving) {
      if (this.started) this.emit('still:end', this.stillFor);
      this.stillFor = 0;
      this.started = false;
      this.reached = false;
    } else {
      this.stillFor += dt;
      if (!this.started && this.stillFor > 0.35) {
        this.started = true;
        this.emit('still:start');
      }
      if (!this.reached && this.stillFor >= this.threshold) {
        this.reached = true;
        this.emit('still:reached');
      }
    }
    this.emit('still:progress', this.t);
  }

  /** Pretend the player moved (e.g. after a cutscene) without emitting end. */
  reset(): void {
    this.stillFor = 0;
    this.started = false;
    this.reached = false;
  }
}
