/**
 * The Village (prologue) — PLACEHOLDER from v2 Phase 1 so the journey runs end to
 * end; the village agent replaces it (GDD §1 "The missing star", §3 "Village prologue").
 *
 * Dusk. The traveller starts beside the well. Examine (or stand still at the
 * well, or Show the way) → the faint warm light in the water brightens: "A star
 * in the water. None in the sky." Petals then drift east along the road. The
 * older traveller further on tells the rumour. The road east leads to the forest.
 */
import type { Material } from '../audio/AudioDirector';
import { Discovery } from '../core/Discovery';
import { services } from '../core/services';
import { settings } from '../core/Settings';
import type { WarmLight } from '../core/WarmLight';
import { WorldScene } from '../core/WorldScene';
import { LINES } from '../data/lines';
import { VILLAGE_TEXT } from '../data/text/village';
import type { VillagePoints } from '../data/worlds';

export class VillageScene extends WorldScene {
  readonly world = 'village' as const;
  readonly soundscape = 'village' as const;

  private P!: VillagePoints;
  private wellLight!: WarmLight;

  constructor() {
    super('Village');
  }

  protected setup(): void {
    this.P = this.layout.points as unknown as VillagePoints;
    const P = this.P;
    this.particles.wind = 10;
    this.particles.setPetals(4);
    this.particles.fireflies(1500, 500, 3, 200, false, 38);
    this.addNpc(P.npc.x, P.npc.y, VILLAGE_TEXT.npc, true, VILLAGE_TEXT.travellerName);

    // the faint light in the well water (the missing star): visible from the start, brighter once examined
    this.wellLight = this.warmLight(P.wellWater.x + 6, P.wellWater.y, { size: 84, depth: 41, intensity: 0.45 });
    this.exitOpen = true;

    new Discovery(this, {
      id: 'village-well',
      zone: { x0: P.well.x - 130, x1: P.well.x + 130 },
      verb: LINES.verbs.examine,
      verbAt: { x: P.well.x + 20, y: 572, r: 120 },
      name: VILLAGE_TEXT.wellName,
      hint: VILLAGE_TEXT.hintWell,
      onStart: () => this.examineWell(),
      restore: () => {
        this.wellLight.intensity = 0.8;
        this.particles.wind = 30;
        this.particles.setPetals(22);
      },
    });
  }

  /** The reveal: the light answers within a second; the road east fills with petals. */
  private examineWell(): Promise<void> {
    const reduced = settings.data.reducedMotion;
    this.tweens.add({ targets: this.wellLight, intensity: 1.15, duration: reduced ? 300 : 1100, ease: 'Sine.easeOut' });
    this.motif('faint', this.P.well.x);
    services.overlay.caption(VILLAGE_TEXT.capWellLight);
    this.time.delayedCall(1200, () => void services.overlay.clue(VILLAGE_TEXT.wellObservation, 4500));
    this.time.delayedCall(2600, () => {
      this.tweens.add({ targets: this.wellLight, intensity: 0.8, duration: 2400 });
      this.particles.wind = 30;
      this.particles.setPetals(22);
      services.overlay.caption(VILLAGE_TEXT.capPetals);
    });
    return new Promise((r) => this.time.delayedCall(3000, r));
  }

  protected material(_x: number, y: number): Material {
    return y > 568 && y < 616 ? 'dirt' : 'grass';
  }

  protected sceneUpdate(_dt: number): void {
    // the well light sways very slightly with the water
    if (!settings.data.reducedMotion) this.wellLight.x = this.P.wellWater.x + 6 + Math.sin(this.sceneTime * 0.6) * 1.5;
  }
}
