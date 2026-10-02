/**
 * Unified input: keyboard (WASD/arrows, E/Space), floating joystick, tap-to-move.
 * Taps are projected to the nearest reachable point (`projectTap`, set by WorldScene,
 * which also shows the ground marker when the tapped point was out of reach).
 */
import Phaser from 'phaser';
import { services } from './services';

export class InputState {
  move = { x: 0, y: 0 };
  interact = false;
  /** any directional intent this frame */
  active = false;
  tapTarget: { x: number; y: number } | null = null;
  /** the player is steering this frame (keys, drag or a new tap): cancels auto-walks */
  steer = false;
  enabled = false;
  /** maps a tapped world point to the nearest reachable one */
  projectTap: (p: { x: number; y: number }) => { x: number; y: number } = (p) => p;
  private keys: Record<string, Phaser.Input.Keyboard.Key>;

  constructor(scene: Phaser.Scene) {
    const kb = scene.input.keyboard!;
    this.keys = kb.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT,E,SPACE', false) as Record<string, Phaser.Input.Keyboard.Key>;
    kb.addCapture('UP,DOWN,LEFT,RIGHT,SPACE');
  }

  /**
   * @param screenToWorld converts CSS px to world design px (for tap-to-move)
   * @param playerPos current feet position (to cancel reached tap targets)
   */
  update(screenToWorld: (x: number, y: number) => { x: number; y: number }, playerPos: { x: number; y: number }): void {
    const k = this.keys;
    const t = services.touch;
    this.interact = false;
    this.move.x = 0;
    this.move.y = 0;
    this.active = false;
    this.steer = false;
    if (!this.enabled || services.overlay.paused) {
      t.tap = null;
      t.interactQueued = false;
      this.tapTarget = null;
      return;
    }
    let x = (k.D.isDown || k.RIGHT.isDown ? 1 : 0) - (k.A.isDown || k.LEFT.isDown ? 1 : 0);
    let y = (k.S.isDown || k.DOWN.isDown ? 1 : 0) - (k.W.isDown || k.UP.isDown ? 1 : 0);
    if (x !== 0 || y !== 0) this.tapTarget = null;
    this.steer = x !== 0 || y !== 0 || t.dragging || !!t.tap;
    if (t.dragging) {
      x = t.vec.x;
      y = t.vec.y;
      this.tapTarget = null;
    }
    if (t.tap) {
      this.tapTarget = this.projectTap(screenToWorld(t.tap.x, t.tap.y));
      t.tap = null;
    }
    if (this.tapTarget && x === 0 && y === 0) {
      const dx = this.tapTarget.x - playerPos.x;
      const dy = this.tapTarget.y - playerPos.y;
      const d = Math.hypot(dx, dy * 2);
      if (d < 8) this.tapTarget = null;
      else {
        const slow = Math.min(1, d / 40);
        x = (dx / Math.max(1, Math.abs(dx) + Math.abs(dy))) * slow * 1.4;
        y = (dy / Math.max(1, Math.abs(dx) + Math.abs(dy))) * slow * 1.4;
        x = Phaser.Math.Clamp(x, -1, 1);
        y = Phaser.Math.Clamp(y, -1, 1);
      }
    }
    this.move.x = x;
    this.move.y = y;
    this.active = x !== 0 || y !== 0;
    if (Phaser.Input.Keyboard.JustDown(k.E) || Phaser.Input.Keyboard.JustDown(k.SPACE) || t.interactQueued) this.interact = true;
    t.interactQueued = false;
  }

  cancelTap(): void {
    this.tapTarget = null;
  }
}
