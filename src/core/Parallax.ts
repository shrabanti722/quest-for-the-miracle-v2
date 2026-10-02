/**
 * Builds the layered world from layout.json. Each layer is a container of
 * texture tiles positioned at x = D·(1 − scrollFactor), where D is the design
 * window's left edge. All objects keep scrollFactor 1; the camera handles zoom.
 */
import Phaser from 'phaser';
import type { LayerDef } from '../data/worlds';
import type { TiledTexture } from './SvgLayerLoader';

export interface BuiltLayer {
  def: LayerDef;
  tex: TiledTexture;
  container: Phaser.GameObjects.Container;
  images: Phaser.GameObjects.Image[];
}

export class Parallax {
  layers: BuiltLayer[] = [];

  constructor(scene: Phaser.Scene, entries: { def: LayerDef; tex: TiledTexture }[], Q: number) {
    for (const { def, tex } of entries) {
      // Map the rasterized width onto the layer's declared width.
      const sx = def.width / tex.width;
      const images = tex.tiles.map((t) =>
        scene.add
          .image(t.x * sx, 0, t.key)
          .setOrigin(0, 0)
          .setScale((1 / Q) * sx, 1 / Q),
      );
      const container = scene.add.container(0, 0, images).setDepth(def.depth);
      this.layers.push({ def, tex, container, images });
    }
  }

  get(key: string): BuiltLayer | undefined {
    return this.layers.find((l) => l.def.key === key);
  }

  update(D: number): void {
    for (const l of this.layers) l.container.x = D * (1 - l.def.scrollFactor);
  }
}
