/**
 * Prompt zones: when the traveller is near an enabled zone, a small contextual
 * prompt appears; E / Space / the touch button triggers it.
 */
export interface Zone {
  id: string;
  x: number;
  y: number;
  /** horizontal reach in design px */
  r: number;
  label: string;
  /** where to draw the prompt (world px); defaults to above the zone */
  promptY?: number;
  enabled: boolean;
  onInteract: () => void;
}

export class Interactables {
  zones: Zone[] = [];
  active: Zone | null = null;

  add(z: Zone): Zone {
    this.zones.push(z);
    return z;
  }

  update(px: number, py: number): Zone | null {
    let best: Zone | null = null;
    let bestD = Infinity;
    for (const z of this.zones) {
      if (!z.enabled) continue;
      const d = Math.abs(px - z.x) + Math.abs(py - z.y) * 0.5;
      if (d < z.r && d < bestD) {
        best = z;
        bestD = d;
      }
    }
    this.active = best;
    return best;
  }

  trigger(): boolean {
    if (!this.active) return false;
    this.active.onInteract();
    return true;
  }
}

/**
 * Hint escalation for one puzzle zone:
 *   stage 1 at 0 s   → world cue
 *   stage 2 at 12 s  → stronger world cue
 *   stage 3 at 25 s  → one line of text
 * The timer resets when the player leaves the zone.
 */
export class HintEscalation {
  elapsed = 0;
  stage = 0;
  constructor(private onStage: (stage: 1 | 2 | 3) => void, private onReset: () => void = () => {}) {}

  update(dt: number, inZone: boolean, solved: boolean): void {
    if (solved || !inZone) {
      if (this.stage > 0) this.onReset();
      this.elapsed = 0;
      this.stage = 0;
      return;
    }
    this.elapsed += dt;
    const next = this.elapsed >= 25 ? 3 : this.elapsed >= 12 ? 2 : 1;
    while (this.stage < next) {
      this.stage++;
      this.onStage(this.stage as 1 | 2 | 3);
    }
  }
}
