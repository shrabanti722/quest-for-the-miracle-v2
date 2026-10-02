/**
 * The clearing's camera: the shared CameraRig plus a horizontal framing offset, so
 * the ending can frame the seated traveller to the left of the centred invitation
 * (board 03: tree and traveller on the left, the pool and the words in the middle).
 */
import { CameraRig } from '../../core/CameraRig';

export class ClearingRig extends CameraRig {
  offsetX = 0;
  targetOffsetX = 0;

  override update(dt: number, px: number, py: number, vx: number, facing: number): void {
    const k = this.reducedMotion ? 1 - Math.exp(-dt * 1.2) : 1 - Math.exp(-dt * 0.55);
    this.offsetX += (this.targetOffsetX - this.offsetX) * k;
    super.update(dt, px + this.offsetX, py, vx, facing);
  }
}
